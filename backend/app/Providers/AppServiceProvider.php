<?php

namespace App\Providers;

use App\Models\PartnerAddressChangeRequest;
use App\Models\User;
use App\Policies\PartnerAddressChangePolicy;
use App\Support\AdminPermissions;
use Carbon\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Carbon::setLocale('id');

        Gate::policy(PartnerAddressChangeRequest::class, PartnerAddressChangePolicy::class);

        foreach (AdminPermissions::ALL as $ability) {
            Gate::define($ability, fn (User $user): bool => AdminPermissions::allows($user, $ability));
        }
    }
}
