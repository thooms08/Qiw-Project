<?php

namespace App\Exceptions;

use RuntimeException;

class XenditException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly string $category,
        public readonly int $httpStatus = 502,
    ) {
        parent::__construct($message);
    }
}
