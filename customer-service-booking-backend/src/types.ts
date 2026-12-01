export interface AuthCustomer {
  id: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthCustomer;
    }
  }
}
