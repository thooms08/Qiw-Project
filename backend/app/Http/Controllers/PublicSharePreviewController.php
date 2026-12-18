<?php

namespace App\Http\Controllers;

use App\Models\Service;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

class PublicSharePreviewController extends Controller
{
    public function show(string $slug): Response
    {
        $service = Service::query()
            ->published()
            ->verifiedPartner()
            ->where('slug', $slug)
            ->first();

        $indexHtml = file_get_contents(public_path('index.html'));
        if ($indexHtml === false) {
            abort(404, 'Frontend belum di-build.');
        }

        $siteUrl = rtrim((string) config('xendit.frontend_url'), '/');
        $url = $siteUrl . '/layanan/' . $slug;
        $title = $service ? $service->title . ' | QIW' : 'QIW | Layanan Jasa Harian Tepercaya';
        $description = $service
            ? trim(preg_replace('/\s+/', ' ', strip_tags($service->description)) ?? '')
            : 'Temukan dan pesan layanan harian dari mitra tepercaya di sekitar Anda melalui QIW.';
        $description = Str::limit($description, 200);
        $image = $service?->photos[0] ?? null;

        if ($image) {
            $scheme = parse_url($image, PHP_URL_SCHEME);
            $image = in_array($scheme, ['http', 'https'], true)
                ? $image
                : $siteUrl . '/' . ltrim($image, '/');
        } else {
            $image = $siteUrl . '/logo.png';
        }

        $escape = static fn(string $value): string => htmlspecialchars(
            $value,
            ENT_QUOTES | ENT_SUBSTITUTE,
            'UTF-8',
        );

        $html = strtr($indexHtml, [
            'QIW | Layanan Jasa Harian Tepercaya' => $escape($title),
            'Temukan dan pesan layanan harian dari mitra tepercaya di sekitar Anda melalui QIW.' => $escape($description),
            'https://qiw.biz.id/' => $escape($url),
            'https://qiw.biz.id/logo.png' => $escape($image),
        ]);

        return response($html, $service ? 200 : 404)
            ->header('Content-Type', 'text/html; charset=UTF-8');
    }
}
