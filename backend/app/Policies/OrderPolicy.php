<?php

namespace App\Policies;

use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    /** Customer atau Mitra pemilik order. */
    public function view(User $user, Order $order): bool
    {
        return $user->id === $order->customer_id || $user->id === $order->partner_id;
    }

    /** Hanya Customer pemilik yang bisa membatalkan. */
    public function cancel(User $user, Order $order): bool
    {
        return $user->id === $order->customer_id && $order->isCancellableByCustomer();
    }

    /** Hanya Mitra pemilik order. */
    public function partnerAction(User $user, Order $order): bool
    {
        return $user->id === $order->partner_id;
    }

    /** Customer bisa upload foto saat in_progress. */
    public function uploadProof(User $user, Order $order): bool
    {
        return $user->id === $order->customer_id && $order->status === 'in_progress';
    }

    /** Hanya peserta yang bisa melihat foto bukti. */
    public function viewProof(User $user, Order $order): bool
    {
        return $user->id === $order->customer_id || $user->id === $order->partner_id;
    }
}
