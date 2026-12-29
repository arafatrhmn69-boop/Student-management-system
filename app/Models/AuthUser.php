<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class AuthUser extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $table = 'auth_users';

    protected $fillable = [
        'email',
        'name',
        'password_hash',
        'role',
        'title',
        'avatar_color',
        'student_id',
        'status',
        'last_login_at',
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected function casts(): array
    {
        return [
            'last_login_at' => 'datetime',
            'student_id' => 'integer',
        ];
    }

    /**
     * The column that stores the password hash.
     */
    public function getAuthPassword(): string
    {
        return $this->password_hash;
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    /**
     * @param  array<int, string>  $permissions  Granted permission keys for this user.
     */
    public function toSessionUser(array $permissions = []): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'title' => $this->title ?? '',
            'avatarColor' => $this->avatar_color ?? 'violet',
            'studentId' => $this->student_id,
            'status' => $this->status,
            'permissions' => array_values($permissions),
        ];
    }
}
