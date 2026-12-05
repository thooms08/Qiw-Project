<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Pertanyaan data fisik per jenis pekerjaan (dikelola sebagai data).
     * type: number | select | multiselect | boolean | text
     */
    public function up(): void
    {
        Schema::create('physical_questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_type_id')->constrained()->cascadeOnDelete();
            $table->string('key', 60);
            $table->string('label', 255);
            $table->enum('type', ['number', 'select', 'multiselect', 'boolean', 'text']);
            $table->json('options')->nullable();   // untuk select/multiselect
            $table->string('unit', 20)->nullable(); // untuk number
            $table->boolean('is_common')->default(false); // pertanyaan umum semua jenis
            $table->boolean('required')->default(true);
            $table->unsignedTinyInteger('sort_order')->default(0);
            $table->timestamps();

            $table->unique(['service_type_id', 'key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('physical_questions');
    }
};
