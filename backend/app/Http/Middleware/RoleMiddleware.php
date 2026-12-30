<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class RoleMiddleware
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if ($user === null) {
            return ApiResponse::error(
                'Autentikasi diperlukan untuk mengakses halaman ini.',
                401,
                'UNAUTHENTICATED',
            );
        }

        if (! $user->is_active) {
            return ApiResponse::error(
                'Akun kamu sedang dinonaktifkan. Hubungi pengelola kantin.',
                403,
                'ACCOUNT_INACTIVE',
            );
        }

        if (! in_array($user->role->value, $roles, true)) {
            return ApiResponse::error(
                'Kamu tidak memiliki izin untuk mengakses fitur ini.',
                403,
                'FORBIDDEN_ROLE',
            );
        }

        return $next($request);
    }
}
