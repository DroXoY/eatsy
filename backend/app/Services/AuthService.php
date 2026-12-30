<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

final class AuthService
{
    /**
     * @param  array{identity: string, password: string, role?: string|null}  $credentials
     * @return array{token: string, user: User}
     */
    public function login(array $credentials): array
    {
        $identity = trim($credentials['identity']);
        $role = $credentials['role'] ?? null;

        $query = User::query()
            ->with('tenant')
            ->where(function ($q) use ($identity): void {
                $q->where('email', $identity)
                    ->orWhere('username', $identity)
                    ->orWhere('nim', $identity);
            });

        if ($role !== null && $role !== '') {
            $query->where('role', $role);
        }

        $user = $query->first();

        if ($user === null || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'identity' => ['Kredensial tidak cocok. Periksa kembali akun dan kata sandi kamu.'],
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'identity' => ['Akun ini sedang dinonaktifkan. Hubungi pengelola kantin.'],
            ]);
        }

        if ($user->isTenantOwner() && ($user->tenant === null || ! $user->tenant->is_active)) {
            throw ValidationException::withMessages([
                'identity' => ['Stan tenant kamu sedang dinonaktifkan oleh pengelola kantin.'],
            ]);
        }

        $token = $user->createToken('eatsy-pwa')->plainTextToken;

        return [
            'token' => $token,
            'user' => $user,
        ];
    }

    /**
     * @param  array{name: string, nim: string, username?: string|null, email: string, phone?: string|null, password: string}  $data
     * @return array{token: string, user: User}
     */
    public function registerStudent(array $data): array
    {
        $user = User::query()->create([
            'name' => trim($data['name']),
            'role' => UserRole::Student,
            'nim' => trim($data['nim']),
            'username' => isset($data['username']) && trim($data['username']) !== '' ? trim($data['username']) : null,
            'email' => strtolower(trim($data['email'])),
            'phone' => isset($data['phone']) && trim($data['phone']) !== '' ? trim($data['phone']) : null,
            'password' => $data['password'],
            'is_active' => true,
        ]);

        $user->load('tenant');
        $token = $user->createToken('eatsy-pwa')->plainTextToken;

        return [
            'token' => $token,
            'user' => $user,
        ];
    }

    public function updatePassword(User $user, string $currentPassword, string $newPassword): void
    {
        if (! Hash::check($currentPassword, $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Kata sandi saat ini tidak sesuai.'],
            ]);
        }

        $user->forceFill([
            'password' => $newPassword,
        ])->save();
    }

    public function logout(User $user): void
    {
        $user->currentAccessToken()?->delete();
    }
}
