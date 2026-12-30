<?php

declare(strict_types=1);

namespace App\Exceptions;

use RuntimeException;

final class DomainException extends RuntimeException
{
    /**
     * @param  array<string, array<int, string>>|null  $errors
     */
    public function __construct(
        string $message,
        public readonly int $httpStatus = 422,
        public readonly string $errorCode = 'DOMAIN_ERROR',
        public readonly ?array $errors = null,
    ) {
        parent::__construct($message);
    }
}
