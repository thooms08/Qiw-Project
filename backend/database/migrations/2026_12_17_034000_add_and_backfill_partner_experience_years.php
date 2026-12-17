<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('physical_questions')) {
            $now = now();
            DB::table('service_types')->orderBy('id')->each(function (object $serviceType) use ($now): void {
                $exists = DB::table('physical_questions')
                    ->where('service_type_id', $serviceType->id)
                    ->where('key', 'experience_years')
                    ->exists();

                if (! $exists) {
                    DB::table('physical_questions')->insert([
                        'service_type_id' => $serviceType->id,
                        'key' => 'experience_years',
                        'label' => 'Pengalaman kerja',
                        'type' => 'number',
                        'unit' => 'tahun',
                        'is_common' => false,
                        'required' => true,
                        'sort_order' => 100,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            });
        }

        if (! Schema::hasColumn('partner_profiles', 'physical_answers')) {
            return;
        }

        DB::table('partner_profiles')
            ->select(['id', 'physical_answers'])
            ->whereNotNull('physical_answers')
            ->orderBy('id')
            ->chunkById(100, function ($profiles): void {
                foreach ($profiles as $profile) {
                    $answers = is_array($profile->physical_answers)
                        ? $profile->physical_answers
                        : json_decode((string) $profile->physical_answers, true);

                    if (! is_array($answers) || ! array_key_exists('experience_years', $answers)) {
                        continue;
                    }

                    $years = filter_var($answers['experience_years'], FILTER_VALIDATE_INT);
                    if ($years === false || $years < 0 || $years > 65535) {
                        continue;
                    }

                    DB::table('partner_profiles')
                        ->where('id', $profile->id)
                        ->update(['experience_years' => $years]);
                }
            });
    }

    public function down(): void
    {
        // Existing physical answers are retained as the source for this profile statistic.
    }
};
