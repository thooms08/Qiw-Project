<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GoogleAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.google.client_id' => 'test-client-id',
            'services.google.client_secret' => 'test-secret',
            'services.google.redirect' => 'http://localhost/api/auth/google/callback',
            'xendit.frontend_url' => 'http://frontend.test',
        ]);
    }

    private function fakeGoogle(array $profile): void
    {
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['access_token' => 'fake-access']),
            'openidconnect.googleapis.com/*' => Http::response($profile),
            'lh3.googleusercontent.com/*' => Http::response('', 404),
        ]);
    }

    private function startState(): string
    {
        $response = $this->get('/api/auth/google/redirect');
        $response->assertRedirect();
        $location = $response->headers->get('Location');
        $this->assertStringStartsWith('https://accounts.google.com/', $location);
        parse_str(parse_url($location, PHP_URL_QUERY), $query);
        $this->assertSame('test-client-id', $query['client_id']);

        return $query['state'];
    }

    private function callbackWith(string $state): array
    {
        $response = $this->get('/api/auth/google/callback?code=abc&state='.$state);
        $response->assertRedirect();
        $location = $response->headers->get('Location');
        $this->assertStringStartsWith('http://frontend.test/auth/google/callback?', $location);
        parse_str(parse_url($location, PHP_URL_QUERY), $query);

        return $query;
    }

    public function test_new_google_user_becomes_customer_with_one_time_code(): void
    {
        $this->fakeGoogle([
            'sub' => 'google-123',
            'email' => 'baru@gmail.com',
            'email_verified' => true,
            'name' => 'Pengguna Baru',
            'picture' => 'https://lh3.googleusercontent.com/a/photo',
        ]);

        $query = $this->callbackWith($this->startState());

        $this->assertArrayHasKey('code', $query);
        $this->assertArrayNotHasKey('token', $query);

        $user = User::where('email', 'baru@gmail.com')->firstOrFail();
        $this->assertSame(Role::Customer, $user->role);
        $this->assertSame('google-123', $user->google_id);
        $this->assertFalse((bool) $user->has_password);
        $this->assertNotEmpty($user->username);

        $this->postJson('/api/auth/google/exchange', ['code' => $query['code']])
            ->assertOk()
            ->assertJsonPath('user.email', 'baru@gmail.com')
            ->assertJsonPath('is_new', true)
            ->assertJsonPath('needs_location', true)
            ->assertJsonStructure(['token']);
    }

    public function test_one_time_code_cannot_be_reused(): void
    {
        $this->fakeGoogle(['sub' => 'g-1', 'email' => 'sekali@gmail.com', 'email_verified' => true, 'name' => 'Sekali']);

        $query = $this->callbackWith($this->startState());

        $this->postJson('/api/auth/google/exchange', ['code' => $query['code']])->assertOk();
        $this->postJson('/api/auth/google/exchange', ['code' => $query['code']])->assertStatus(422);
    }

    public function test_existing_password_account_cannot_be_linked_by_email_alone(): void
    {
        $existing = User::create([
            'name' => 'Customer Lama',
            'email' => 'lama@gmail.com',
            'password' => 'password123',
            'role' => Role::Customer,
        ]);

        $this->fakeGoogle(['sub' => 'g-2', 'email' => 'lama@gmail.com', 'email_verified' => true, 'name' => 'Customer Lama']);

        $query = $this->callbackWith($this->startState());

        $this->assertSame('account_link_required', $query['error']);
        $this->assertSame(1, User::where('email', 'lama@gmail.com')->count());
        $this->assertNull($existing->fresh()->google_id);
        $this->assertTrue((bool) $existing->fresh()->has_password);

        $this->postJson('/api/auth/login', [
            'identifier' => 'lama@gmail.com',
            'password' => 'password123',
        ])->assertOk();
    }

    public function test_partner_email_is_rejected(): void
    {
        User::create([
            'name' => 'Mitra',
            'email' => 'mitra@gmail.com',
            'password' => 'password123',
            'role' => Role::Partner,
        ]);

        $this->fakeGoogle(['sub' => 'g-3', 'email' => 'mitra@gmail.com', 'email_verified' => true, 'name' => 'Mitra']);

        $query = $this->callbackWith($this->startState());

        $this->assertSame('role_not_allowed', $query['error']);
        $this->assertArrayNotHasKey('code', $query);
        $this->assertNull(User::where('email', 'mitra@gmail.com')->first()->google_id);
    }

    public function test_unverified_google_email_is_rejected(): void
    {
        $this->fakeGoogle(['sub' => 'g-4', 'email' => 'belum@gmail.com', 'email_verified' => false, 'name' => 'Belum']);

        $query = $this->callbackWith($this->startState());

        $this->assertSame('unverified_email', $query['error']);
        $this->assertDatabaseMissing('users', ['email' => 'belum@gmail.com']);
    }

    public function test_invalid_state_is_rejected(): void
    {
        $this->fakeGoogle(['sub' => 'g-5', 'email' => 'x@gmail.com', 'email_verified' => true, 'name' => 'X']);

        $query = $this->callbackWith('state-palsu');

        $this->assertSame('invalid_state', $query['error']);
        Http::assertNothingSent();
    }

    public function test_state_cannot_be_reused(): void
    {
        $this->fakeGoogle(['sub' => 'g-6', 'email' => 'ulang@gmail.com', 'email_verified' => true, 'name' => 'Ulang']);

        $state = $this->startState();
        $this->callbackWith($state);
        $query = $this->callbackWith($state);

        $this->assertSame('invalid_state', $query['error']);
    }

    public function test_google_account_can_set_password_without_current_password(): void
    {
        $user = User::create([
            'name' => 'Akun Google',
            'email' => 'setpw@gmail.com',
            'password' => 'random-long-secret-value',
            'role' => Role::Customer,
        ]);
        $user->forceFill(['google_id' => 'g-7', 'has_password' => false])->save();

        Sanctum::actingAs($user);

        $this->patchJson('/api/profile/set-password', [
            'password' => 'passwordbaru1',
            'password_confirmation' => 'passwordbaru1',
        ])->assertOk();

        $this->assertTrue((bool) $user->fresh()->has_password);

        // Kedua kali ditolak karena sudah punya password
        $this->patchJson('/api/profile/set-password', [
            'password' => 'passwordlain1',
            'password_confirmation' => 'passwordlain1',
        ])->assertStatus(422);
    }

    public function test_redirect_reports_error_when_not_configured(): void
    {
        config(['services.google.client_id' => null]);

        $response = $this->get('/api/auth/google/redirect');
        $response->assertRedirect();
        $this->assertStringContainsString('error=not_configured', $response->headers->get('Location'));
    }
}
