<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Notifications\DatabaseNotification;

/**
 * @mixin DatabaseNotification
 */
final class NotificationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var array<string, mixed> $payload */
        $payload = is_array($this->data) ? $this->data : [];

        return [
            'id' => $this->id,
            'kind' => (string) ($payload['kind'] ?? 'general'),
            'title' => (string) ($payload['title'] ?? 'Notifikasi EatSy'),
            'body' => (string) ($payload['body'] ?? ''),
            'data' => $payload,
            'is_read' => $this->read_at !== null,
            'read_at' => $this->read_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
