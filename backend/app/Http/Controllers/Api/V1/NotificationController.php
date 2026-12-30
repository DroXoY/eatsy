<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\NotificationResource;
use App\Models\User;
use App\Services\NotificationService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class NotificationController extends Controller
{
    public function __construct(
        private readonly NotificationService $notificationService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $limit = (int) $request->query('limit', '30');

        $result = $this->notificationService->listForUser($user, $limit);

        return ApiResponse::success([
            'unread_count' => $result['unread_count'],
            'notifications' => NotificationResource::collection($result['notifications'])->resolve($request),
        ], 'Daftar notifikasi berhasil dimuat.');
    }

    public function markAsRead(Request $request, string $notificationId): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $notification = $this->notificationService->markAsRead($user, $notificationId);

        return ApiResponse::success(
            (new NotificationResource($notification))->resolve($request),
            'Notifikasi ditandai sudah dibaca.',
        );
    }

    public function markAllAsRead(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $updatedCount = $this->notificationService->markAllAsRead($user);

        return ApiResponse::success([
            'marked_count' => $updatedCount,
        ], 'Semua notifikasi ditandai sudah dibaca.');
    }
}
