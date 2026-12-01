<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Kategori layanan berdasarkan tingkat risiko (umum, menengah, tinggi).
     */
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->enum('risk_level', ['low', 'medium', 'high']);
            $table->boolean('requires_admin_verification')->default(false);
            $table->unsignedTinyInteger('min_photos')->default(3);
            $table->unsignedTinyInteger('min_videos')->default(1);
            $table->unsignedTinyInteger('min_certificates')->default(0);
            $table->unsignedTinyInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('categories');
    }
};
