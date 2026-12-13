<?php

namespace Database\Seeders;

use App\Models\PhysicalQuestion;
use App\Models\ServiceType;
use Illuminate\Database\Seeder;

/**
 * Seeder pertanyaan data fisik per jenis pekerjaan (dikelola sebagai data).
 * Pertanyaan umum (is_common) dipakai semua jenis.
 */
class PhysicalQuestionSeeder extends Seeder
{
    public function run(): void
    {
        // Pertanyaan umum semua jenis
        $common = [
            ['key' => 'height', 'label' => 'Tinggi badan', 'type' => 'number', 'unit' => 'cm'],
            ['key' => 'weight', 'label' => 'Berat badan', 'type' => 'number', 'unit' => 'kg'],
            ['key' => 'blood_type', 'label' => 'Golongan darah', 'type' => 'select', 'options' => ['A', 'B', 'AB', 'O', 'Tidak tahu']],
            ['key' => 'health_issues', 'label' => 'Ada kondisi kesehatan yang perlu diketahui? (asma, jantung, darah tinggi, dll)', 'type' => 'boolean'],
            ['key' => 'health_notes', 'label' => 'Jelaskan kondisi kesehatan tersebut', 'type' => 'text', 'required' => false],
        ];

        // Pertanyaan khusus per jenis pekerjaan
        $specific = [
            'kuli-bangunan' => [
                ['key' => 'experience_years', 'label' => 'Pengalaman kerja', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'lift_capacity', 'label' => 'Kemampuan angkat beban', 'type' => 'select', 'options' => ['< 10 kg', '10-25 kg', '25-50 kg', '> 50 kg']],
                ['key' => 'injury_history', 'label' => 'Pernah mengalami cedera atau penyakit yang memengaruhi pekerjaan fisik?', 'type' => 'boolean'],
                ['key' => 'injury_notes', 'label' => 'Jelaskan cedera/penyakit tersebut', 'type' => 'text', 'required' => false],
                ['key' => 'skills', 'label' => 'Keahlian spesifik', 'type' => 'multiselect', 'options' => ['Batu/konstruksi', 'Kayu/bekisting', 'Cat/plamir', 'Keramik', 'Atap', 'Plester/acian', 'Cor/besi']],
                ['key' => 'has_tools', 'label' => 'Memiliki alat kerja sendiri', 'type' => 'boolean'],
            ],
            'kuli-serabutan' => [
                ['key' => 'jobs', 'label' => 'Jenis pekerjaan yang sanggup dilakukan', 'type' => 'multiselect', 'options' => ['Tukang kebun', 'Cuci & setrika', 'Bersih-bersih rumah', 'Cat ulang', 'Bantu hajatan', 'Perawatan makam', 'Lainnya']],
                ['key' => 'experience_years', 'label' => 'Pengalaman kerja', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'allergies', 'label' => 'Alergi atau pantangan', 'type' => 'text', 'required' => false],
            ],
            'kuli-angkut' => [
                ['key' => 'lift_capacity', 'label' => 'Kemampuan angkat beban', 'type' => 'select', 'options' => ['< 10 kg', '10-25 kg', '25-50 kg', '> 50 kg']],
                ['key' => 'experience_years', 'label' => 'Pengalaman kerja', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'back_injury', 'label' => 'Riwayat cedera punggung atau sendi', 'type' => 'boolean'],
                ['key' => 'has_equipment', 'label' => 'Memiliki alat bantu', 'type' => 'multiselect', 'options' => ['Troli', 'Gerobak', 'Derek/manual', 'Tidak punya'], 'required' => false],
            ],
            'perawatan-pelayanan' => [
                ['key' => 'skills', 'label' => 'Keahlian spesifik', 'type' => 'multiselect', 'options' => ['Makeup pengantin', 'Makeup wisuda/party', 'Hair do', 'Dekorasi', 'Nail art', 'Pijat kecantikan']],
                ['key' => 'experience_years', 'label' => 'Pengalaman kerja', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'skin_allergy', 'label' => 'Alergi produk kosmetik atau kondisi kulit tertentu', 'type' => 'boolean'],
                ['key' => 'has_equipment', 'label' => 'Membawa peralatan sendiri', 'type' => 'boolean'],
            ],
            'supir-kendaraan' => [
                ['key' => 'license_type', 'label' => 'Jenis dan golongan SIM', 'type' => 'multiselect', 'options' => ['SIM A', 'SIM B1', 'SIM B2', 'SIM C', 'Belum punya']],
                ['key' => 'license_expiry', 'label' => 'Masa berlaku SIM sampai', 'type' => 'text'],
                ['key' => 'vehicle_types', 'label' => 'Jenis kendaraan yang dikuasai', 'type' => 'multiselect', 'options' => ['Mobil manual', 'Mobil matic', 'Motor', 'Minibus', 'Truk']],
                ['key' => 'needs_glasses', 'label' => 'Perlu kacamata saat mengemudi', 'type' => 'boolean'],
                ['key' => 'has_vehicle', 'label' => 'Memiliki kendaraan sendiri', 'type' => 'boolean'],
            ],
            'servis-elektronik-mesin' => [
                ['key' => 'service_field', 'label' => 'Bidang servis', 'type' => 'multiselect', 'options' => ['AC', 'Kulkas', 'Mesin cuci', 'TV', 'Kipas', 'Pompa air', 'Kendaraan', 'Lainnya']],
                ['key' => 'experience_years', 'label' => 'Pengalaman', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'has_equipment', 'label' => 'Peralatan yang dimiliki lengkap', 'type' => 'boolean'],
                ['key' => 'willing_travel', 'label' => 'Bersedia datang ke lokasi pelanggan', 'type' => 'boolean'],
            ],
            'kesehatan-pelayanan' => [
                ['key' => 'service_field', 'label' => 'Bidang layanan', 'type' => 'multiselect', 'options' => ['Baby sitter', 'Pijat/urut', 'Instruktur gym', 'Instruktur yoga', 'Perawat home care', 'Penata lansia']],
                ['key' => 'experience_years', 'label' => 'Pengalaman', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'vaccination_history', 'label' => 'Riwayat vaksinasi (Hepatitis B, flu, dll)', 'type' => 'text', 'required' => false],
                ['key' => 'infectious_disease', 'label' => 'Ada riwayat penyakit menular yang relevan?', 'type' => 'boolean'],
                ['key' => 'available_schedule', 'label' => 'Ketersediaan jadwal kerja', 'type' => 'select', 'options' => ['Pagi', 'Siang', 'Sore', 'Malam', 'Fleksibel']],
            ],
            'teknologi-pemrograman' => [
                ['key' => 'skills', 'label' => 'Bidang keahlian', 'type' => 'multiselect', 'options' => ['Perakitan & fabrikasi', 'Servis mesin produksi', 'Las & kelistrikan industri', 'Servis laptop/komputer', 'Servis handphone', 'Instalasi CCTV', 'Jaringan/server']],
                ['key' => 'experience_years', 'label' => 'Pengalaman', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'has_equipment', 'label' => 'Peralatan yang dimiliki (toolkit, mesin ukur, laptop, dsb)', 'type' => 'text', 'required' => false],
                ['key' => 'work_mode', 'label' => 'Kesediaan bekerja', 'type' => 'select', 'options' => ['Datang ke lokasi', 'Jarak jauh', 'Keduanya']],
            ],
            'manajemen-akuntansi' => [
                ['key' => 'skills', 'label' => 'Bidang keahlian', 'type' => 'multiselect', 'options' => ['Pencatatan transaksi', 'Laporan keuangan', 'Pajak/SPT', 'Konsultan bisnis', 'Perizinan', 'HR/kepegawaian']],
                ['key' => 'experience_years', 'label' => 'Pengalaman', 'type' => 'number', 'unit' => 'tahun'],
                ['key' => 'software', 'label' => 'Perangkat lunak yang dikuasai', 'type' => 'multiselect', 'options' => ['Excel', 'Accurate', 'Zahir', 'Xero', 'SAP', 'Pajak online DJP'], 'required' => false],
                ['key' => 'part_time', 'label' => 'Ketersediaan waktu paruh waktu', 'type' => 'select', 'options' => ['Harian', 'Mingguan', 'Bulanan', 'Fleksibel']],
            ],
        ];

        $typeIds = ServiceType::whereIn('slug', array_keys($specific))->pluck('id', 'slug');

        // Pertanyaan umum: seed untuk semua jenis
        foreach ($typeIds as $slug => $typeId) {
            foreach ($common as $index => $q) {
                $this->upsertQuestion($typeId, $q, $index, true);
            }
        }

        foreach ($specific as $slug => $questions) {
            if (! isset($typeIds[$slug])) {
                continue;
            }
            foreach ($questions as $index => $q) {
                $this->upsertQuestion($typeIds[$slug], $q, 100 + $index, false);
            }
        }

        $this->command?->info('Pertanyaan data fisik: seed selesai ('.$typeIds->count().' jenis x pertanyaan umum + spesifik).');
    }

    /** @param  array<string, mixed>  $q */
    private function upsertQuestion(int $typeId, array $q, int $sort, bool $isCommon): void
    {
        PhysicalQuestion::updateOrCreate(
            ['service_type_id' => $typeId, 'key' => $q['key']],
            [
                'label' => $q['label'],
                'type' => $q['type'],
                'options' => $q['options'] ?? null,
                'unit' => $q['unit'] ?? null,
                'is_common' => $isCommon,
                'required' => $q['required'] ?? true,
                'sort_order' => $sort,
            ]
        );
    }
}
