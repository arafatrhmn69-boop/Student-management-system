<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ActivityLogger;
use App\Services\PermissionService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RolePermissionController extends Controller
{
    public function __construct(
        private PermissionService $permissions,
        private ActivityLogger $activityLogger,
    ) {
    }

    /**
     * Catalogue plus the effective permission matrix for every role.
     */
    public function index()
    {
        $matrix = $this->permissions->matrix();

        $roles = [];
        foreach (PermissionService::ROLE_LABELS as $role => $label) {
            $roles[] = [
                'role' => $role,
                'label' => $label,
                'locked' => $role === PermissionService::ADMIN_ROLE,
                'permissions' => $matrix[$role],
            ];
        }

        return response()->json([
            'permissions' => PermissionService::catalog(),
            'roles' => $roles,
        ]);
    }

    /**
     * Update a single role's permission map (or restore its defaults).
     */
    public function update(Request $request, string $role)
    {
        if (! in_array($role, PermissionService::EDITABLE_ROLES, true)) {
            return response()->json([
                'error' => 'Administrator permissions cannot be changed — admins always have full access.',
            ], 422);
        }

        $validated = $request->validate([
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['boolean'],
            'restoreDefaults' => ['sometimes', 'boolean'],
        ]);

        if (($validated['restoreDefaults'] ?? false) === true) {
            $updated = $this->permissions->restoreDefaults($role);
            $action = 'restored to defaults';
        } else {
            $changes = $validated['permissions'] ?? [];

            $changes = array_filter(
                $changes,
                fn ($key) => PermissionService::isValidKey((string) $key),
                ARRAY_FILTER_USE_KEY,
            );

            if ($changes === []) {
                return response()->json(['error' => 'Provide at least one permission to update.'], 422);
            }

            $updated = $this->permissions->updateRole($role, $changes);
            $action = 'updated';
        }

        $label = PermissionService::ROLE_LABELS[$role] ?? ucfirst($role);

        $this->activityLogger->log(
            'user',
            'Role permissions updated',
            "Permissions for the {$label} role were {$action}.",
        );

        return response()->json([
            'role' => $role,
            'label' => $label,
            'locked' => false,
            'permissions' => $updated,
            'message' => "{$label} permissions {$action}.",
        ]);
    }
}
