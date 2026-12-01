<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Layanan katalog yang ditawarkan mitra dengan tarif dinamis.
     * price_unit: minute | hour | day (satuan dasar tarif).
     */
    public function up(): void
    {
        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_type_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->string('slug')->unique();
            $table->text('description');
            $table->string('area')->nullable();
            $table->decimal('price_amount', 12, 2);
            $table->enum('price_unit', ['minute', 'hour', 'day']);
            $table->unsignedInteger('min_duration')->default(1);
            $table->json('photos')->nullable();
            $table->string('video_url')->nullable();
            $table->boolean('is_featured')->default(false);
            $table->unsignedInteger('views_count')->default(0);
            $table->boolean('is_published')->default(true);
            $table->decimal('rating_avg', 3, 2)->default(0);
            $table->unsignedInteger('reviews_count')->default(0);
            $table->timestamps();

            $table->index(['service_type_id', 'is_published']);
            $table->index('price_amount');
            $table->index('rating_avg');
            $table->index('views_count');
            $table->index('is_featured');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('services');
    }
};
