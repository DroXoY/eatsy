<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_student_can_register_and_fetch_profile(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Yani Putri',
            'nim' => '24410100099',
            'username' => 'yaniputri',
            'email' => 'yani@dinamika.ac.id',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ]);

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.role', 'student')
            ->assertJsonPath('data.user.nim', '24410100099');

        $token = (string) $response->json('data.token');

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'yani@dinamika.ac.id');
    }

    public function test_student_can_login_with_username_nim_or_email(): void
    {
        foreach (['mhs1', '24410100001', 'mhs1@dinamika.ac.id'] as $identity) {
            $this->postJson('/api/v1/auth/login', [
                'identity' => $identity,
                'password' => 'password',
                'role' => 'student',
            ])
                ->assertOk()
                ->assertJsonPath('success', true)
                ->assertJsonPath('data.user.nim', '24410100001');
        }
    }

    public function test_tenant_owner_login_includes_tenant_profile_and_supports_password_update_and_logout(): void
    {
        $login = $this->postJson('/api/v1/auth/login', [
            'identity' => 'rini@tenant.com',
            'password' => 'password',
            'role' => 'tenant_owner',
        ]);

        $login->assertOk()
            ->assertJsonPath('data.user.role', 'tenant_owner')
            ->assertJsonPath('data.user.tenant.slug', 'dapur-bu-rini');

        $token = (string) $login->json('data.token');

        $this->withToken($token)
            ->patchJson('/api/v1/auth/password', [
                'current_password' => 'password',
                'password' => 'newsecret123',
                'password_confirmation' => 'newsecret123',
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        // Pastikan sandi baru berlaku
        $this->postJson('/api/v1/auth/login', [
            'identity' => 'rini@tenant.com',
            'password' => 'newsecret123',
            'role' => 'tenant_owner',
        ])->assertOk();
    }

    public function test_login_fails_with_invalid_password(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'identity' => 'mhs1',
            'password' => 'salah123',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath('error_code', 'VALIDATION_ERROR');
    }
}
