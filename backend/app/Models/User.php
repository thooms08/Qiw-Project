<?php

namespace App\Models;

use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'password', 'role'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /** Profil mitra (hanya relevan untuk role partner). */
    public function profile()
    {
        return $this->hasOne(PartnerProfile::class);
    }

    /** Layanan katalog milik mitra. */
    public function services()
    {
        return $this->hasMany(Service::class);
    }

    /** Percakapan sebagai customer. */
    public function customerConversations()
    {
        return $this->hasMany(Conversation::class, 'customer_id');
    }

    /** Percakapan sebagai mitra. */
    public function partnerConversations()
    {
        return $this->hasMany(Conversation::class, 'partner_id');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => Role::class,
        ];
    }
}
