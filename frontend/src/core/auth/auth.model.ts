import {asRole, IRole} from './access.model';

// GET /api/auth/me: is login on, who is logged in, is Google offered.
export class AuthUserModel {
    public id: number | null = null;
    public name: string | null = null;
    public email: string | null = null;
    public role: IRole = 'public';                 // vip: the Mentorship group

    constructor(item: any) {
        this.id = item?.id ?? null;
        this.name = item?.name || null;
        this.email = item?.email || null;
        this.role = asRole(item?.role);
    }
}

// GET /api/auth/invite/<code>: is a Mentorship invite link still on.
export class InviteModel {
    public valid: boolean = false;
    public name: string | null = null;

    constructor(item: any) {
        this.valid = item?.valid ?? false;
        this.name = item?.name ?? null;
    }
}

export default class AuthStateModel {
    public enabled: boolean = false;          // false: local development, the API is open
    public configured: boolean = true;
    public user: AuthUserModel | null = null;
    public googleClientId: string | null = null;   // set: "Continue with Google" is offered
    public emailVerify: boolean = true;            // false: a signup logs in at once, no emailed code

    constructor(item: any) {
        this.enabled = item?.enabled ?? false;
        this.configured = item?.configured ?? true;
        this.user = item?.user ? new AuthUserModel(item.user) : null;
        this.googleClientId = item?.google_client_id ?? null;
        this.emailVerify = item?.email_verify ?? true;
    }
}
