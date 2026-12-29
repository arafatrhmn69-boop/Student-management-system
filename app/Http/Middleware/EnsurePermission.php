<?php

namespace App\Http\Middleware;

use App\Services\PermissionService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePermission
{
    public function __construct(private PermissionService $permissions)
    {
    }

    /**
     * Ensure the authenticated user holds at least one of the given permissions.
     *
     * Usage: ->middleware('permission:can_edit_student')
     *        ->middleware('permission:can_manage_users,can_manage_roles')
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['error' => 'You need to sign in to continue.'], 401);
        }

        if ($user->status !== 'active') {
            return response()->json(['error' => 'This account has been deactivated. Contact your administrator.'], 403);
        }

        if ($permissions === []) {
            return $next($request);
        }

        foreach ($permissions as $permission) {
            if ($this->permissions->userHas($user, $permission)) {
                return $next($request);
            }
        }

        return response()->json([
            'error' => 'You do not have permission to perform this action.',
            'missingPermission' => $permissions[0],
        ], 403);
    }
}
