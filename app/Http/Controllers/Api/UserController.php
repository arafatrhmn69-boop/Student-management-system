<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuthUser;
use App\Services\ActivityLogger;
use App\Services\PermissionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    private const ROLES = ['admin', 'teacher', 'student'];

    private const AVATAR_COLORS = ['violet', 'blue', 'green', 'amber', 'rose', 'cyan'];

    public function __construct(
        private PermissionService $permissions,
        private ActivityLogger $activityLogger,
    ) {
    }

    /**
     * Paginated, searchable list of every account (admins, teachers, students).
     */
    public function index(Request $request)
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'role' => ['nullable', Rule::in(['', ...self::ROLES])],
            'status' => ['nullable', Rule::in(['', 'active', 'inactive'])],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $search = trim((string) ($validated['search'] ?? ''));
        $role = (string) ($validated['role'] ?? '');
        $status = (string) ($validated['status'] ?? '');
        $page = (int) ($validated['page'] ?? 1);
        $limit = (int) ($validated['limit'] ?? 10);

        $query = AuthUser::query();

        if ($search !== '') {
            $like = '%'.$search.'%';
            $query->where(function ($q) use ($like) {
                $q->where('name', 'ilike', $like)
                  ->orWhere('email', 'ilike', $like);
            });
        }

        if ($role !== '') {
            $query->where('role', $role);
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        $total = (clone $query)->count();

        $rows = $query
            ->orderByRaw("CASE role WHEN 'admin' THEN 0 WHEN 'teacher' THEN 1 ELSE 2 END")
            ->orderBy('name')
            ->offset(($page - 1) * $limit)
            ->limit($limit)
            ->get();

        $viewerId = (int) $request->user()->id;

        return response()->json([
            'data' => $rows->map(fn (AuthUser $user) => $this->serialize($user, $viewerId))->values()->all(),
            'total' => $total,
            'page' => $page,
            'limit' => $limit,
            'totalPages' => max(1, (int) ceil($total / $limit)),
            'counts' => $this->counts(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:160'],
            'role' => ['required', Rule::in(self::ROLES)],
            'title' => ['nullable', 'string', 'max:120'],
            'password' => ['nullable', 'string', 'min:8', 'max:72'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
            'avatarColor' => ['nullable', Rule::in(self::AVATAR_COLORS)],
        ]);

        $email = mb_strtolower(trim((string) $validated['email']));

        if ($this->emailExists($email)) {
            return response()->json([
                'error' => 'Invalid request data.',
                'details' => [['path' => 'email', 'message' => 'An account with this email already exists.']],
            ], 422);
        }

        $temporaryPassword = null;
        $password = $validated['password'] ?? null;

        if (! is_string($password) || $password === '') {
            $password = Str::password(12, symbols: false);
            $temporaryPassword = $password;
        }

        $role = (string) $validated['role'];

        $user = AuthUser::create([
            'name' => trim((string) $validated['name']),
            'email' => $email,
            'password_hash' => Hash::make($password),
            'role' => $role,
            'title' => trim((string) ($validated['title'] ?? '')) ?: $this->defaultTitle($role),
            'avatar_color' => (string) ($validated['avatarColor'] ?? self::AVATAR_COLORS[array_rand(self::AVATAR_COLORS)]),
            'student_id' => null,
            'status' => (string) ($validated['status'] ?? 'active'),
        ]);

        $this->activityLogger->log(
            'user',
            'User account created',
            "{$user->name} was added as a {$this->roleLabel($user->role)}.",
        );

        return response()->json([
            'user' => $this->serialize($user, (int) $request->user()->id),
            'temporaryPassword' => $temporaryPassword,
            'message' => 'User account created.',
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $userId = $this->parseId($id);
        if (! $userId) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        $user = AuthUser::find($userId);
        if (! $user) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'email' => ['sometimes', 'string', 'email', 'max:160'],
            'role' => ['sometimes', Rule::in(self::ROLES)],
            'title' => ['sometimes', 'nullable', 'string', 'max:120'],
            'status' => ['sometimes', Rule::in(['active', 'inactive'])],
        ]);

        if ($validated === []) {
            return response()->json(['error' => 'Provide at least one field to update.'], 422);
        }

        $viewer = $request->user();
        $isSelf = (int) $viewer->id === (int) $user->id;

        if ($isSelf && array_key_exists('role', $validated) && $validated['role'] !== $user->role) {
            return response()->json(['error' => 'You cannot change your own role.'], 422);
        }

        if ($isSelf && array_key_exists('status', $validated) && $validated['status'] !== 'active') {
            return response()->json(['error' => 'You cannot deactivate your own account.'], 422);
        }

        if (array_key_exists('email', $validated)) {
            $email = mb_strtolower(trim((string) $validated['email']));
            if ($this->emailExists($email, (int) $user->id)) {
                return response()->json([
                    'error' => 'Invalid request data.',
                    'details' => [['path' => 'email', 'message' => 'An account with this email already exists.']],
                ], 422);
            }
            $validated['email'] = $email;
        }

        $nextRole = (string) ($validated['role'] ?? $user->role);
        $nextStatus = (string) ($validated['status'] ?? $user->status);

        if ($user->role === 'admin' && ($nextRole !== 'admin' || $nextStatus !== 'active')) {
            if (! $this->hasOtherActiveAdmin((int) $user->id)) {
                return response()->json([
                    'error' => 'At least one active administrator must remain in the workspace.',
                ], 422);
            }
        }

        $passwordReset = false;
        $user->fill($validated);

        if (array_key_exists('role', $validated) && $nextRole !== 'student') {
            // Only student accounts can be linked to a student record.
            $user->student_id = null;
        }

        if ($user->isDirty() && ($user->isDirty('role') || $user->isDirty('status'))) {
            $passwordReset = true;
        }

        $user->save();

        if ($passwordReset) {
            // Force a fresh sign-in with the new role / status.
            $user->tokens()->delete();
        }

        $this->activityLogger->log(
            'user',
            'User account updated',
            "{$user->name}'s account details were updated.",
        );

        return response()->json([
            'user' => $this->serialize($user, (int) $viewer->id),
            'message' => 'User updated.',
        ]);
    }

    /**
     * Toggle (or explicitly set) an account's Active / Inactive status.
     */
    public function updateStatus(Request $request, string $id)
    {
        $userId = $this->parseId($id);
        if (! $userId) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        $user = AuthUser::find($userId);
        if (! $user) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        $validated = $request->validate([
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        $viewer = $request->user();
        $isSelf = (int) $viewer->id === (int) $user->id;
        $next = (string) ($validated['status'] ?? ($user->status === 'active' ? 'inactive' : 'active'));

        if ($isSelf && $next === 'inactive') {
            return response()->json(['error' => 'You cannot deactivate your own account.'], 422);
        }

        if ($user->role === 'admin' && $next === 'inactive' && ! $this->hasOtherActiveAdmin((int) $user->id)) {
            return response()->json(['error' => 'At least one active administrator must remain in the workspace.'], 422);
        }

        $user->status = $next;
        $user->save();

        if ($next !== 'active') {
            // Sign the account out everywhere so an inactive user cannot keep using a token.
            $user->tokens()->delete();
        }

        $this->activityLogger->log(
            'user',
            $next === 'active' ? 'User account activated' : 'User account deactivated',
            "{$user->name}'s account was marked {$next}.",
        );

        return response()->json([
            'user' => $this->serialize($user, (int) $viewer->id),
            'message' => $next === 'active' ? 'Account activated.' : 'Account deactivated.',
        ]);
    }

    /**
     * Reset an account password. Generates a secure temporary password when
     * the admin does not supply one, and signs the user out of old sessions.
     */
    public function resetPassword(Request $request, string $id)
    {
        $userId = $this->parseId($id);
        if (! $userId) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        $user = AuthUser::find($userId);
        if (! $user) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        $validated = $request->validate([
            'password' => ['nullable', 'string', 'min:8', 'max:72'],
        ]);

        $temporaryPassword = $validated['password'] ?? null;
        if (! is_string($temporaryPassword) || $temporaryPassword === '') {
            $temporaryPassword = Str::password(12, symbols: false);
        }

        $user->password_hash = Hash::make($temporaryPassword);
        $user->save();
        $user->tokens()->delete();

        $this->activityLogger->log(
            'user',
            'Password reset',
            "{$user->name}'s password was reset by an administrator.",
        );

        return response()->json([
            'temporaryPassword' => $temporaryPassword,
            'user' => $this->serialize($user, (int) $request->user()->id),
            'message' => "Password reset for {$user->name}.",
        ]);
    }

    public function destroy(Request $request, string $id)
    {
        $userId = $this->parseId($id);
        if (! $userId) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        $user = AuthUser::find($userId);
        if (! $user) {
            return response()->json(['error' => 'User not found.'], 404);
        }

        if ((int) $request->user()->id === (int) $user->id) {
            return response()->json(['error' => 'You cannot delete your own account.'], 422);
        }

        if ($user->role === 'admin' && ! $this->hasOtherActiveAdmin((int) $user->id)) {
            return response()->json(['error' => 'At least one active administrator must remain in the workspace.'], 422);
        }

        $name = $user->name;
        $user->tokens()->delete();
        $user->delete();

        $this->activityLogger->log('user', 'User account deleted', "{$name} was removed from the workspace.");

        return response()->json(['success' => true, 'message' => 'User deleted.']);
    }

    private function serialize(AuthUser $user, int $viewerId): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'title' => $user->title ?? '',
            'status' => $user->status,
            'avatarColor' => $user->avatar_color ?? 'violet',
            'studentId' => $user->student_id,
            'isSelf' => (int) $user->id === $viewerId,
            'lastLoginAt' => $user->last_login_at?->toISOString(),
            'createdAt' => $user->created_at?->toISOString(),
        ];
    }

    /**
     * Aggregate counters for the user management header cards.
     *
     * @return array<string, int>
     */
    private function counts(): array
    {
        $counts = ['all' => 0, 'admin' => 0, 'teacher' => 0, 'student' => 0, 'active' => 0, 'inactive' => 0];

        $rows = AuthUser::query()
            ->selectRaw('role, status, count(*) as aggregate')
            ->groupBy('role', 'status')
            ->get();

        foreach ($rows as $row) {
            $count = (int) $row->aggregate;
            $counts['all'] += $count;

            foreach ([(string) $row->role, (string) $row->status] as $bucket) {
                if (array_key_exists($bucket, $counts)) {
                    $counts[$bucket] += $count;
                }
            }
        }

        return $counts;
    }

    private function emailExists(string $email, ?int $ignoreId = null): bool
    {
        $query = AuthUser::query()->whereRaw('lower(email) = ?', [$email]);

        if ($ignoreId) {
            $query->where('id', '!=', $ignoreId);
        }

        return $query->exists();
    }

    private function hasOtherActiveAdmin(int $ignoreId): bool
    {
        return AuthUser::query()
            ->where('role', 'admin')
            ->where('status', 'active')
            ->where('id', '!=', $ignoreId)
            ->exists();
    }

    private function defaultTitle(string $role): string
    {
        return match ($role) {
            'admin' => 'School Administrator',
            'teacher' => 'Faculty',
            default => 'Student',
        };
    }

    private function roleLabel(string $role): string
    {
        return PermissionService::ROLE_LABELS[$role] ?? ucfirst($role);
    }

    private function parseId(string $id): ?int
    {
        if (! preg_match('/^[1-9]\d{0,9}$/', $id)) {
            return null;
        }

        $value = (int) $id;

        return $value > 0 ? $value : null;
    }
}
