<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Broadcasting\BroadcastException;
use Illuminate\Support\Facades\Log;
use Throwable;

final class SafeBroadcast
{
    /**
     * Memancarkan event broadcast tanpa menggagalkan respons API apabila server WebSocket (Reverb) sedang tidak aktif.
     */
    public static function dispatch(object $event): void
    {
        try {
            event($event);
        } catch (BroadcastException $exception) {
            Log::warning('Broadcast WebSocket dilewati karena server Reverb tidak terjangkau.', [
                'event' => $event::class,
                'message' => $exception->getMessage(),
            ]);
        } catch (Throwable $exception) {
            if (str_contains(strtolower($exception->getMessage()), 'pusher') || str_contains(strtolower($exception->getMessage()), 'reverb') || str_contains(strtolower($exception->getMessage()), 'curl')) {
                Log::warning('Broadcast WebSocket gagal terhubung ke Reverb; klien akan memakai fallback polling.', [
                    'event' => $event::class,
                    'message' => $exception->getMessage(),
                ]);

                return;
            }

            throw $exception;
        }
    }
}
