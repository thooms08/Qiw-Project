<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfilePasswordVerificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_check_current_password(): void
    {
        $user = User::create([
            'name' => 'Customer Password',
            'email' => 'password-check@example.test',
            'password' => 'ValidPassword123!',
            'role' => Role::Customer,
        ]);
        $user->forceFill(['has_password' => true])->save();
        Sanctum::actingAs($user);

        $this->postJson('/api/profile/password/verify-current', [
            'current_password' => 'ValidPassword123!',
        ])
            ->assertOk()
            ->assertJsonPath('valid', true);

        $this->postJson('/api/profile/password/verify-current', [
            'current_password' => 'IncorrectPassword123!',
        ])
            ->assertOk()
            ->assertJsonPath('valid', false);
    }

    public function test_current_password_check_requires_authentication(): void
    {
        $this->postJson('/api/profile/password/verify-current', [
            'current_password' => 'AnyPassword123!',
        ])->assertUnauthorized();
    }
}
