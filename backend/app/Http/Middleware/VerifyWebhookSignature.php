<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Contracts\PaymentGatewayInterface;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class VerifyWebhookSignature
{
    public function __construct(
        private readonly PaymentGatewayInterface $paymentGateway,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $signature = $request->header('X-Signature');
        $rawBody = $request->getContent();

        if (! $this->paymentGateway->verifyWebhookSignature($rawBody, is_string($signature) ? $signature : null)) {
            return ApiResponse::error(
                'Tanda tangan webhook pembayaran tidak valid.',
                400,
                'INVALID_WEBHOOK_SIGNATURE',
            );
        }

        return $next($request);
    }
}
