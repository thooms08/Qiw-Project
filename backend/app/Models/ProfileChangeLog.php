<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Crypt;

#[Fillable(['user_id', 'changed_field', 'old_value', 'new_value', 'ip_address'])]
class ProfileChangeLog extends Model
{
    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Catat perubahan. Untuk field sensitif (email, phone), nilai dienkripsi.
     * Password hanya dicatat kejadiannya, tanpa nilai.
     */
    public static function record(
        int $userId,
        string $field,
        mixed $oldValue,
        mixed $newValue,
        ?string $ip = null,
    ): void {
        $sensitiveFields = ['email', 'phone_whatsapp', 'nik'];

        if ($field === 'password') {
            self::create([
                'user_id' => $userId,
                'changed_field' => 'password',
                'old_value' => null,
                'new_value' => null,
                'ip_address' => $ip,
            ]);

            return;
        }

        $encode = function (mixed $value) use ($sensitiveFields, $field): ?string {
            if ($value === null) {
                return null;
            }
            $str = is_string($value) ? $value : json_encode($value);
            if (in_array($field, $sensitiveFields, true)) {
                return Crypt::encryptString($str);
            }

            return $str;
        };

        self::create([
            'user_id' => $userId,
            'changed_field' => $field,
            'old_value' => $encode($oldValue),
            'new_value' => $encode($newValue),
            'ip_address' => $ip,
        ]);
    }
}
