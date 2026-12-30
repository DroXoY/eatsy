<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AdminOverviewController;
use App\Http\Controllers\Api\V1\AdminRefundController;
use App\Http\Controllers\Api\V1\AdminSettlementController;
use App\Http\Controllers\Api\V1\AdminTenantController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CartController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\CheckoutController;
use App\Http\Controllers\Api\V1\KdsOrderController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\OrderRefundController;
use App\Http\Controllers\Api\V1\PaymentWebhookController;
use App\Http\Controllers\Api\V1\TenantFinanceController;
use App\Http\Controllers\Api\V1\TenantMenuController;
use App\Http\Controllers\Api\V1\TenantStatusController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Public Catalog & Multi-Tenant Cart Estimator
    Route::get('/catalog', [CatalogController::class, 'index']);
    Route::post('/cart/estimate', [CartController::class, 'estimate']);

    // Signed Payment Webhook (PBI-07 & PBI-08)
    Route::post('/webhooks/payment', [PaymentWebhookController::class, 'handle'])
        ->middleware('webhook.signature');

    // Authentication (Rate Limited)
    Route::prefix('auth')->group(function (): void {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::get('/me', [AuthController::class, 'me']);
            Route::patch('/password', [AuthController::class, 'updatePassword']);
            Route::post('/logout', [AuthController::class, 'logout']);
        });
    });

    // In-App Notifications (PBI-11)
    Route::middleware('auth:sanctum')->prefix('notifications')->group(function (): void {
        Route::get('/', [NotificationController::class, 'index']);
        Route::patch('/read-all', [NotificationController::class, 'markAllAsRead']);
        Route::patch('/{notificationId}/read', [NotificationController::class, 'markAsRead']);
    });

    // Buyer / Student Checkout, Tracking & Partial Refund Request (PBI-07, PBI-11, PBI-12, PBI-18)
    Route::middleware(['auth:sanctum', 'role:student'])->group(function (): void {
        Route::post('/checkout', [CheckoutController::class, 'store'])->middleware('throttle:20,1');
        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/orders/{orderCode}', [OrderController::class, 'show']);
        Route::post('/orders/sub/{tenantOrder}/refund-request', [OrderRefundController::class, 'store']);
    });

    // Local Demo Payment Simulator (PBI-07)
    Route::post('/payments/{payment}/simulate', [PaymentWebhookController::class, 'simulate'])
        ->middleware(['auth:sanctum', 'throttle:30,1']);

    // Tenant Owner Endpoints (PBI-03, PBI-09, PBI-10, PBI-13)
    Route::prefix('tenant')
        ->middleware(['auth:sanctum', 'role:tenant_owner'])
        ->group(function (): void {
            Route::patch('/status', [TenantStatusController::class, 'update']);
            Route::get('/menus', [TenantMenuController::class, 'index']);
            Route::post('/menus', [TenantMenuController::class, 'store']);
            Route::patch('/menus/{menu}', [TenantMenuController::class, 'update']);
            Route::delete('/menus/{menu}', [TenantMenuController::class, 'destroy']);
            Route::patch('/menus/{menu}/stock', [TenantMenuController::class, 'updateStock']);
            Route::get('/menus/{menu}/stock-movements', [TenantMenuController::class, 'stockMovements']);

            // Kitchen Display System (KDS), Pickup Verification & Partial Cancel (PBI-09, PBI-10, PBI-13, PBI-18)
            Route::get('/orders', [KdsOrderController::class, 'index']);
            Route::patch('/orders/{tenantOrder}/status', [KdsOrderController::class, 'updateStatus']);
            Route::post('/orders/{tenantOrder}/verify-pickup', [KdsOrderController::class, 'verifyPickup']);
            Route::post('/orders/{tenantOrder}/cancel', [KdsOrderController::class, 'cancel']);

            // Tenant Finance Summary & Settlements (PBI-16)
            Route::get('/finance/summary', [TenantFinanceController::class, 'summary']);
            Route::get('/finance/settlements', [TenantFinanceController::class, 'settlements']);
            Route::post('/finance/settlements', [TenantFinanceController::class, 'requestSettlement']);
        });

    // Canteen Admin Endpoints (PBI-14, PBI-16, PBI-18)
    Route::prefix('admin')
        ->middleware(['auth:sanctum', 'role:admin'])
        ->group(function (): void {
            Route::get('/overview', [AdminOverviewController::class, 'index']);
            Route::get('/tenants', [AdminTenantController::class, 'index']);
            Route::post('/tenants', [AdminTenantController::class, 'store']);
            Route::patch('/tenants/{tenant}', [AdminTenantController::class, 'update']);

            // Admin Settlements (PBI-16)
            Route::get('/settlements', [AdminSettlementController::class, 'index']);
            Route::post('/settlements', [AdminSettlementController::class, 'store']);
            Route::patch('/settlements/{settlement}', [AdminSettlementController::class, 'update']);

            // Admin Refunds (PBI-18)
            Route::get('/refunds', [AdminRefundController::class, 'index']);
            Route::patch('/refunds/{refund}', [AdminRefundController::class, 'update']);
        });
});
