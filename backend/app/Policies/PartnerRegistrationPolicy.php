<?php

namespace App\Policies;

use App\Models\PartnerRegistration;
use App\Models\User;

/**
 * Hanya pemilik pendaftaran atau admin yang boleh mengakses.
 */
class PartnerRegistrationPolicy
{
    public function view(User $user, PartnerRegistration $registration): bool
    {
        return $user->id === $registration->user_id;
    }

    public function update(User $user, PartnerRegistration $registration): bool
    {
        return $user->id === $registration->user_id && $registration->isDraft();
    }

    public function viewFile(User $user, PartnerRegistration $registration): bool
    {
        return $user->id === $registration->user_id;
    }
}
