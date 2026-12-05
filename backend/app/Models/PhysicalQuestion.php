<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Pertanyaan data fisik dikelola sebagai data per jenis pekerjaan.
 *
 * @property string $type number|select|multiselect|boolean|text
 */
#[Fillable(['service_type_id', 'key', 'label', 'type', 'options', 'unit', 'is_common', 'required', 'sort_order'])]
class PhysicalQuestion extends Model
{
    protected function casts(): array
    {
        return [
            'options' => 'array',
            'is_common' => 'boolean',
            'required' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /** @return BelongsTo<ServiceType, $this> */
    public function serviceType(): BelongsTo
    {
        return $this->belongsTo(ServiceType::class);
    }
}
