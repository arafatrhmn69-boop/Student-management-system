<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuthUser;
use App\Services\PermissionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function __construct(private PermissionService $permissions)
    {
    }

    public function login(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:160'],
            'password' => ['required', 'string', 'max:256'],
            'role' => ['nullable', 'string', 'in:admin,teacher,student'],
        ]);

        $email = mb_strtolower(trim($validated['email']));
        $password = $validated['password'];
        $requestedRole = $validated['role'] ?? null;

        // Case-insensitive lookup so legacy/imported accounts with mixed-case emails still work.
        $account = AuthUser::whereRaw('lower(email) = ?', [$email])->first();

        $valid = $account ? Hash::check($password, $account->password_hash) : false;
        if (! $account || ! $valid) {
            return response()->json(['error' => 'That email and password combination is not recognised.'], 401);
        }

        if ($account->status !== 'active') {
            return response()->json(['error' => 'This account has been deactivated. Contact your administrator.'], 403);
        }

        $role = in_array($account->role, ['admin', 'teacher', 'student'], true) ? $account->role : 'student';
        if ($requestedRole && $requestedRole !== $role) {
            $roleLabel = $this->roleLabel($role);
            return response()->json([
                'error' => "This account belongs to the {$roleLabel} role. Select the {$roleLabel} tab and try again.",
            ], 403);
        }

        $account->forceFill(['last_login_at' => now()])->save();

        // Revoke existing tokens for a clean session (optional but tidy).
        $account->tokens()->delete();
        $token = $account->createToken('northstar-session')->plainTextToken;

        return response()->json([
            'user' => $this->sessionUser($account),
            'token' => $token,
        ]);
    }

    public function logout(Request $request)
    {
        $user = $request->user();
        if ($user && $request->user()->currentAccessToken()) {
            $request->user()->currentAccessToken()->delete();
        }

        return response()->json(['success' => true]);
    }

    public function session(Request $request)
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['user' => null]);
        }

        if ($user->status !== 'active') {
            // A token issued before the account was deactivated must stop working.
            $user->tokens()->delete();

            return response()->json([
                'error' => 'This account has been deactivated. Contact your administrator.',
            ], 403);
        }

        return response()->json(['user' => $this->sessionUser($user)]);
    }

    /**
     * The signed-in user's effective permissions (used to refresh the UI
     * after an administrator changes a role's access).
     */
    public function permissions(Request $request)
    {
        $user = $request->user();

        if (! $user || $user->status !== 'active') {
            return response()->json([
                'error' => 'This account has been deactivated. Contact your administrator.',
            ], 403);
        }

        return response()->json([
            'permissions' => $this->permissions->forUser($user),
        ]);
    }

    private function sessionUser(AuthUser $user): array
    {
        return $user->toSessionUser($this->permissions->forUser($user));
    }

    private function roleLabel(string $role): string
    {
        return match ($role) {
            'admin' => 'Administrator',
            'teacher' => 'Teacher',
            default => 'Student',
        };
    }
}
