<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthLoginValidationTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Artisan::call('migrate', ['--path' => 'database/migrations/0001_01_01_000000_create_users_table.php']);
        Artisan::call('migrate', ['--path' => 'database/migrations/2026_11_26_173845_create_personal_access_tokens_table.php']);
        Artisan::call('migrate', ['--path' => 'database/migrations/2026_11_26_174012_add_role_to_users_table.php']);
        Artisan::call('migrate', ['--path' => 'database/migrations/2026_12_06_013701_add_profile_fields_to_users_table.php']);

        User::create([
            'name' => 'Budi Santoso',
            'email' => 'customer@qiw.test',
            'password' => Hash::make('password'),
            'role' => Role::Customer,
            'username' => 'budi_santoso',
            'display_name' => 'Budi Santoso',
        ]);
    }

    public function test_missing_identifier_returns_validation_error(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'password' => 'password',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['identifier'])
            ->assertJsonMissingValidationErrors(['password']);
    }

    public function test_invalid_email_format_returns_identifier_validation_error(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'identifier' => 'bukan-email@salah',
            'password' => 'password',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['identifier']);
    }

    public function test_unregistered_email_returns_generic_credential_error_without_leaking(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'identifier' => 'tidakterdaftar@qiw.test',
            'password' => 'password',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('credential_error', true)
            ->assertJsonMissingPath('errors.identifier')
            ->assertJsonMissingPath('errors.password');
    }

    public function test_wrong_password_returns_same_generic_credential_error_without_leaking(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'identifier' => 'customer@qiw.test',
            'password' => 'password-salah',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('credential_error', true)
            ->assertJsonMissingPath('errors.identifier')
            ->assertJsonMissingPath('errors.password');
    }

    public function test_wrong_password_for_username_returns_generic_credential_error(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'identifier' => 'budi_santoso',
            'password' => 'password-salah',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('credential_error', true)
            ->assertJsonMissingPath('errors.password');
    }

    public function test_valid_email_login_returns_user_and_token(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'identifier' => 'CUSTOMER@qiw.test',
            'password' => 'password',
        ]);

        $response->assertOk()
            ->assertJsonPath('user.email', 'customer@qiw.test')
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonStructure(['user' => ['id', 'name', 'email', 'role'], 'token']);
    }

    public function test_valid_username_login_returns_user_and_token(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'identifier' => 'BUDI_SANTOSO',
            'password' => 'password',
        ]);

        $response->assertOk()
            ->assertJsonPath('user.email', 'customer@qiw.test')
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonStructure(['user' => ['id', 'name', 'email', 'role'], 'token']);
    }
}
