<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Butir 1: Ganti "Teknologi dan Pemrograman" menjadi "Teknologi dan Manufaktur" (slug teknologi-manufaktur).
     * Butir 2: Nonaktifkan "Manajemen dan Akuntansi" secara aman (tanpa menghapus pesanan/ulasan/transaksi lama).
     */
    public function up(): void
    {
        if (! Schema::hasColumn('service_types', 'is_active')) {
            Schema::table('service_types', function (Blueprint $table) {
                $table->boolean('is_active')->default(true)->after('sort_order');
                $table->index('is_active');
            });
        }

        // Butir 1: perbarui nama & slug Teknologi dan Manufaktur (jaga relasi id tetap utuh)
        $hasNewSlug = DB::table('service_types')->where('slug', 'teknologi-manufaktur')->exists();
        $oldTech = DB::table('service_types')->where('slug', 'teknologi-pemrograman')->first();

        if ($oldTech && ! $hasNewSlug) {
            DB::table('service_types')
                ->where('id', $oldTech->id)
                ->update([
                    'name' => 'Teknologi dan Manufaktur',
                    'slug' => 'teknologi-manufaktur',
                    'description' => 'Jasa Teknologi dan Manufaktur profesional dan tervalidasi.',
                    'updated_at' => now(),
                ]);
        } elseif ($hasNewSlug) {
            DB::table('service_types')
                ->where('slug', 'teknologi-manufaktur')
                ->update([
                    'name' => 'Teknologi dan Manufaktur',
                    'description' => 'Jasa Teknologi dan Manufaktur profesional dan tervalidasi.',
                    'updated_at' => now(),
                ]);
        }

        // Sinkronkan label lama di partner_profiles bila ada
        if (Schema::hasTable('partner_profiles') && Schema::hasColumn('partner_profiles', 'service_type')) {
            DB::table('partner_profiles')
                ->whereIn('service_type', ['Teknologi & Pemrograman', 'Teknologi dan Pemrograman', 'Teknologi Manufaktur'])
                ->update(['service_type' => 'Teknologi dan Manufaktur']);
        }

        // Perbarui deskripsi kategori Berisiko Tinggi (hapus penyebutan keuangan)
        DB::table('categories')
            ->where('slug', 'berisiko-tinggi')
            ->update([
                'description' => 'Jasa dengan risiko tinggi yang menyangkut kesehatan dan teknologi manufaktur. Mitra tervalidasi admin.',
                'updated_at' => now(),
            ]);

        // Butir 2: sembunyikan/nonaktifkan Manajemen & Akuntansi secara aman (relasi order/review lama tetap utuh)
        $akuntansi = DB::table('service_types')->where('slug', 'manajemen-akuntansi')->first();
        if ($akuntansi) {
            DB::table('service_types')
                ->where('id', $akuntansi->id)
                ->update([
                    'is_active' => false,
                    'updated_at' => now(),
                ]);

            // Nonaktifkan layanan katalog di bawah jenis ini agar tidak muncul di publik
            if (Schema::hasTable('services')) {
                DB::table('services')
                    ->where('service_type_id', $akuntansi->id)
                    ->update(['is_published' => false, 'updated_at' => now()]);
            }
        }
    }

    public function down(): void
    {
        $tech = DB::table('service_types')->where('slug', 'teknologi-manufaktur')->first();
        if ($tech) {
            DB::table('service_types')
                ->where('id', $tech->id)
                ->update([
                    'name' => 'Teknologi & Pemrograman',
                    'slug' => 'teknologi-pemrograman',
                    'updated_at' => now(),
                ]);
        }

        DB::table('service_types')
            ->where('slug', 'manajemen-akuntansi')
            ->update(['is_active' => true, 'updated_at' => now()]);

        if (Schema::hasColumn('service_types', 'is_active')) {
            Schema::table('service_types', function (Blueprint $table) {
                $table->dropIndex(['is_active']);
                $table->dropColumn('is_active');
            });
        }
    }
};
