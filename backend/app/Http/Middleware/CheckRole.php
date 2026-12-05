<?php

namespace App\Http\Middleware;

use App\Enums\Role;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Batasi akses endpoint berdasarkan role pengguna.
 * Pakai: ->middleware('role:partner') atau 'role:customer,partner'
 */
class CheckRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Belum masuk.'], 401);
        }

        $allowed = array_map(fn (string $role) => Role::from($role), $roles);

        if (! in_array($user->role, $allowed, true)) {
            return response()->json(['message' => 'Tidak berhak mengakses bagian ini.'], 403);
        }

        return $next($request);
    }
}
