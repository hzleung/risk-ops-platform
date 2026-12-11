import { HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { LoggerService } from '../logger/logger.service';
import { catchError, throwError } from 'rxjs';

export const errorInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const logger = inject(LoggerService);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        if (err.status === 401) {
          // Handle unauthorized error
          logger.error('Unauthorized request', err);
        } else if (err.status === 403) {
          // Handle forbidden error
          logger.error('Forbidden request', err);
        } else if (err.status === 404) {
          // Handle not found error
          logger.error('Resource not found', err);
        } else {
          // Handle other errors
          logger.error('An error occurred', err);
        }
      } else {
        // Handle non-HTTP errors
        logger.error('An unexpected error occurred', err);
      }
      return throwError(() => err);
    }),
  )
}