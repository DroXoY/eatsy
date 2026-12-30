<?php

declare(strict_types=1);

namespace App\Providers;

use App\Contracts\PaymentGatewayInterface;
use App\Models\Menu;
use App\Models\TenantOrder;
use App\Policies\AdminPolicy;
use App\Policies\TenantMenuPolicy;
use App\Policies\TenantOrderPolicy;
use App\Services\Payment\SimulatedQrisGateway;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(PaymentGatewayInterface::class, function (): PaymentGatewayInterface {
            $driver = (string) config('eatsy.payment_gateway', 'simulated_qris');
            $secret = (string) config('eatsy.payment_webhook_secret', 'eatsy-local-webhook-secret');

            return match ($driver) {
                default => new SimulatedQrisGateway($secret),
            };
        });
    }

    public function boot(): void
    {
        Gate::policy(Menu::class, TenantMenuPolicy::class);
        Gate::policy(TenantOrder::class, TenantOrderPolicy::class);
        Gate::define('admin.overview', [AdminPolicy::class, 'viewOverview']);
        Gate::define('admin.tenants', [AdminPolicy::class, 'manageTenants']);
        Gate::define('admin.settlements', [AdminPolicy::class, 'manageSettlements']);
        Gate::define('admin.refunds', [AdminPolicy::class, 'manageRefunds']);
    }
}
