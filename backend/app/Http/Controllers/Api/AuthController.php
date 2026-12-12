<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuthUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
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

        $account = AuthUser::where('email', $email)->first();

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
            'user' => $account->toSessionUser(),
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

        return response()->json(['user' => $user->toSessionUser()]);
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
