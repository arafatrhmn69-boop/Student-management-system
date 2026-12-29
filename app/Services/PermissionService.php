<?php

namespace App\Services;

use App\Models\AuthUser;
use App\Models\RolePermission;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

/**
 * Central registry for Northstar's role & permission system.
 *
 * Permissions are stored per role in `role_permissions` (see the
 * create_permissions_tables migration). The array below is the source of
 * truth for the permission catalogue and for the default matrix that the
 * PermissionSeeder installs. Administrators always bypass every check.
 */
class PermissionService
{
    public const CACHE_KEY = 'northstar.role_permissions';

    public const ADMIN_ROLE = 'admin';

    /** Roles whose permissions can be edited from the admin panel. */
    public const EDITABLE_ROLES = ['teacher', 'student'];

    public const ROLE_LABELS = [
        'admin' => 'Administrator',
        'teacher' => 'Teacher',
        'student' => 'Student',
    ];

    /**
     * The permission catalogue. Keys are stored in the database and sent to
     * the frontend so the UI can hide or disable unauthorized actions.
     *
     * @var array<string, array{label: string, description: string, group: string, sortOrder: int}>
     */
    public const PERMISSIONS = [
        'can_add_student' => [
            'label' => 'Add students',
            'description' => 'Create new student profiles and enroll them.',
            'group' => 'Students',
            'sortOrder' => 10,
        ],
        'can_edit_student' => [
            'label' => 'Edit students',
            'description' => 'Update student records, including inline table edits.',
            'group' => 'Students',
            'sortOrder' => 20,
        ],
        'can_delete_student' => [
            'label' => 'Delete students',
            'description' => 'Remove student records and their related data.',
            'group' => 'Students',
            'sortOrder' => 30,
        ],
        'can_manage_attendance' => [
            'label' => 'Manage attendance',
            'description' => 'Take the register and update attendance records.',
            'group' => 'Attendance',
            'sortOrder' => 40,
        ],
        'can_manage_fees' => [
            'label' => 'Manage fees & payments',
            'description' => 'Record, edit, and delete fee payments.',
            'group' => 'Finance',
            'sortOrder' => 50,
        ],
        'can_view_reports' => [
            'label' => 'View reports',
            'description' => 'Access the reports workspace and export data.',
            'group' => 'Reports',
            'sortOrder' => 60,
        ],
        'can_manage_courses' => [
            'label' => 'Manage courses',
            'description' => 'Create and edit courses, instructors, and schedules.',
            'group' => 'Academics',
            'sortOrder' => 70,
        ],
        'can_manage_events' => [
            'label' => 'Manage calendar events',
            'description' => 'Publish and update events on the school calendar.',
            'group' => 'Academics',
            'sortOrder' => 80,
        ],
        'can_manage_settings' => [
            'label' => 'Manage school settings',
            'description' => 'Update the school profile and academic preferences.',
            'group' => 'Administration',
            'sortOrder' => 90,
        ],
        'can_manage_users' => [
            'label' => 'Manage users',
            'description' => 'Create, edit, deactivate, and delete user accounts.',
            'group' => 'Administration',
            'sortOrder' => 100,
            'adminOnly' => true,
        ],
        'can_manage_roles' => [
            'label' => 'Manage roles & permissions',
            'description' => 'Change which permissions each role receives.',
            'group' => 'Administration',
            'sortOrder' => 110,
            'adminOnly' => true,
        ],
    ];

    /**
     * Default permission matrix, used by the seeder and by "restore defaults".
     * Administrators are intentionally absent: they always receive everything.
     *
     * @var array<string, array<string, bool>>
     */
    public const DEFAULTS = [
        'teacher' => [
            'can_add_student' => false,
            'can_edit_student' => true,
            'can_delete_student' => false,
            'can_manage_attendance' => true,
            'can_manage_fees' => false,
            'can_view_reports' => true,
            'can_manage_courses' => false,
            'can_manage_events' => false,
            'can_manage_settings' => false,
            'can_manage_users' => false,
            'can_manage_roles' => false,
        ],
        'student' => [
            'can_add_student' => false,
            'can_edit_student' => false,
            'can_delete_student' => false,
            'can_manage_attendance' => false,
            'can_manage_fees' => false,
            'can_view_reports' => false,
            'can_manage_courses' => false,
            'can_manage_events' => false,
            'can_manage_settings' => false,
            'can_manage_users' => false,
            'can_manage_roles' => false,
        ],
    ];

    /**
     * The catalogue as an ordered list, ready for JSON responses.
     *
     * @return array<int, array{key: string, label: string, description: string, group: string, sortOrder: int}>
     */
    public static function catalog(): array
    {
        $items = [];
        foreach (self::PERMISSIONS as $key => $meta) {
            $items[] = [
                'key' => $key,
                'label' => $meta['label'],
                'description' => $meta['description'],
                'group' => $meta['group'],
                'sortOrder' => $meta['sortOrder'],
                'adminOnly' => (bool) ($meta['adminOnly'] ?? false),
            ];
        }

        usort($items, fn (array $a, array $b) => $a['sortOrder'] <=> $b['sortOrder']);

        return $items;
    }

    /**
     * @return array<int, string>
     */
    public static function keys(): array
    {
        return array_keys(self::PERMISSIONS);
    }

    public static function isValidKey(string $key): bool
    {
        return array_key_exists($key, self::PERMISSIONS);
    }

    /**
     * Permissions that stay with the Administrator role. They are shown in
     * the matrix for transparency but cannot be granted to other roles.
     */
    public static function isAdminOnly(string $key): bool
    {
        return (bool) (self::PERMISSIONS[$key]['adminOnly'] ?? false);
    }

    /**
     * @return array<string, bool>
     */
    public static function defaultFor(string $role): array
    {
        $defaults = self::DEFAULTS[$role] ?? [];
        $matrix = [];

        foreach (self::keys() as $key) {
            $matrix[$key] = (bool) ($defaults[$key] ?? false);
        }

        return $matrix;
    }

    /**
     * Effective permissions for a role: database overrides merged over defaults.
     *
     * @return array<string, bool>
     */
    public function forRole(string $role): array
    {
        if ($role === self::ADMIN_ROLE) {
            return array_fill_keys(self::keys(), true);
        }

        $defaults = self::defaultFor($role);
        $stored = $this->stored()[$role] ?? [];
        $matrix = [];

        foreach (self::keys() as $key) {
            $matrix[$key] = array_key_exists($key, $stored)
                ? (bool) $stored[$key]
                : (bool) ($defaults[$key] ?? false);
        }

        return $matrix;
    }

    /**
     * Permission map for every role, used by the Role & Permissions screen.
     *
     * @return array<string, array<string, bool>>
     */
    public function matrix(): array
    {
        $matrix = [];
        foreach (array_keys(self::ROLE_LABELS) as $role) {
            $matrix[$role] = $this->forRole($role);
        }

        return $matrix;
    }

    /**
     * Keys granted to the given user. Administrators get every key.
     *
     * @return array<int, string>
     */
    public function forUser(?AuthUser $user): array
    {
        if (! $user) {
            return [];
        }

        $matrix = $this->forRole((string) $user->role);

        return array_keys(array_filter($matrix, fn (bool $allowed) => $allowed));
    }

    /**
     * Strict permission check. Inactive accounts never pass.
     */
    public function userHas(?AuthUser $user, string $permission): bool
    {
        if (! $user || $user->status !== 'active') {
            return false;
        }

        if ($user->role === self::ADMIN_ROLE) {
            return true;
        }

        return (bool) ($this->forRole((string) $user->role)[$permission] ?? false);
    }

    /**
     * Persist a partial permission map for a role.
     *
     * @param  array<string, mixed>  $permissions
     * @return array<string, bool>
     */
    public function updateRole(string $role, array $permissions): array
    {
        foreach ($permissions as $key => $allowed) {
            if (! self::isValidKey((string) $key) || self::isAdminOnly((string) $key)) {
                continue;
            }

            RolePermission::query()->updateOrCreate(
                ['role' => $role, 'permission_key' => (string) $key],
                ['allowed' => (bool) $allowed],
            );
        }

        $this->flush();

        return $this->forRole($role);
    }

    /**
     * Reset a role back to the shipped defaults.
     *
     * @return array<string, bool>
     */
    public function restoreDefaults(string $role): array
    {
        foreach (self::defaultFor($role) as $key => $allowed) {
            RolePermission::query()->updateOrCreate(
                ['role' => $role, 'permission_key' => $key],
                ['allowed' => $allowed],
            );
        }

        $this->flush();

        return $this->forRole($role);
    }

    public function flush(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * Stored overrides, cached to keep permission checks cheap.
     *
     * @return array<string, array<string, bool>>
     */
    private function stored(): array
    {
        return Cache::remember(self::CACHE_KEY, now()->addMinutes(30), function (): array {
            // Guards against permission checks running before migrations.
            if (! Schema::hasTable('role_permissions')) {
                return [];
            }

            $rows = RolePermission::query()->get(['role', 'permission_key', 'allowed']);
            $map = [];

            foreach ($rows as $row) {
                $map[(string) $row->role][(string) $row->permission_key] = (bool) $row->allowed;
            }

            return $map;
        });
    }
}
