<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthCustomerRegisterTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Artisan::call('migrate', ['--path' => 'database/migrations/0001_01_01_000000_create_users_table.php']);
        Artisan::call('migrate', ['--path' => 'database/migrations/2026_11_26_173845_create_personal_access_tokens_table.php']);
        Artisan::call('migrate', ['--path' => 'database/migrations/2026_11_26_174012_add_role_to_users_table.php']);
        Artisan::call('migrate', ['--path' => 'database/migrations/2026_12_06_013701_add_profile_fields_to_users_table.php']);
    }

    public function test_customer_can_register_with_valid_data(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Siti Aminah',
            'email' => 'Siti.Aminah@qiw.test',
            'phone_whatsapp' => '081234567890',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ]);

        $response->assertCreated()
            ->assertJsonPath('user.name', 'Siti Aminah')
            ->assertJsonPath('user.email', 'siti.aminah@qiw.test')
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonStructure(['user' => ['id', 'name', 'email', 'role'], 'token']);

        $this->assertDatabaseHas('users', [
            'email' => 'siti.aminah@qiw.test',
            'phone_whatsapp' => '6281234567890',
            'role' => Role::Customer->value,
            'email_verified_at' => null,
        ]);
    }

    public function test_customer_cannot_register_with_existing_email(): void
    {
        User::create([
            'name' => 'Budi',
            'email' => 'budi@qiw.test',
            'password' => Hash::make('password123'),
            'role' => Role::Customer,
        ]);

        $response = $this->postJson('/api/auth/register', [
            'name' => 'Budi Baru',
            'email' => 'BUDI@qiw.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_customer_register_validates_password_and_confirmation(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Andi',
            'email' => 'andi.customer@qiw.test',
            'password' => 'pendek',
            'password_confirmation' => 'beda',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }
}
