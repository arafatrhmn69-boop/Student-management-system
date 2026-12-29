<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\RolePermission;
use App\Services\PermissionService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;

/**
 * Installs the permission catalogue and the default role matrix.
 *
 * Safe to run repeatedly: existing rows are kept so an administrator's
 * custom toggles are never silently overwritten.
 *
 *   php artisan db:seed --class=PermissionSeeder
 */
class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        foreach (PermissionService::catalog() as $item) {
            Permission::query()->updateOrCreate(
                ['key' => $item['key']],
                [
                    'label' => $item['label'],
                    'description' => $item['description'],
                    'group_name' => $item['group'],
                    'sort_order' => $item['sortOrder'],
                ],
            );
        }

        foreach (PermissionService::EDITABLE_ROLES as $role) {
            foreach (PermissionService::defaultFor($role) as $key => $allowed) {
                RolePermission::query()->firstOrCreate(
                    ['role' => $role, 'permission_key' => $key],
                    ['allowed' => $allowed],
                );
            }
        }

        Cache::forget(PermissionService::CACHE_KEY);
    }
}
