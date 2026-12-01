<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Profil mitra: biodata, lokasi, status verifikasi.
     */
    public function up(): void
    {
        Schema::create('partner_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->text('bio')->nullable();
            $table->string('address')->nullable();
            $table->string('city')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('photo_url')->nullable();
            $table->unsignedSmallInteger('experience_years')->default(0);
            $table->unsignedInteger('completed_jobs')->default(0);
            $table->enum('verification_status', ['verified', 'pending', 'rejected'])->default('pending');
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();

            $table->index(['latitude', 'longitude']);
            $table->index('verification_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partner_profiles');
    }
};
