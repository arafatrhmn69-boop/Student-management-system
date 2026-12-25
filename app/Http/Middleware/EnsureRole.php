<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * Ensure the authenticated user has one of the allowed roles.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['error' => 'You need to sign in to continue.'], 401);
        }

        if (! empty($roles) && ! in_array($user->role, $roles, true)) {
            return response()->json(['error' => 'Your role does not have access to this resource.'], 403);
        }

        if ($user->status !== 'active') {
            return response()->json(['error' => 'This account has been deactivated. Contact your administrator.'], 403);
        }

        return $next($request);
    }
}
