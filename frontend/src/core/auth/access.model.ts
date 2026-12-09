export type IFeature = 'data' | 'replay' | 'paper' | 'scenarios';
export type IRole = 'admin' | 'vip' | 'public';

export const asRole = (v: unknown): IRole => (v === 'admin' || v === 'vip' ? v : 'public');

// GET /api/access: what this user may open; admins also see what everyone else may open.
export default class AccessModel {
    public role: IRole = 'public';
    public features: IFeature[] = [];
    public memberFeatures: IFeature[] = [];
    public all: IFeature[] = [];

    constructor(item: any) {
        this.role = asRole(item?.role);
        this.features = item?.features ?? [];
        this.memberFeatures = item?.member_features ?? [];
        this.all = item?.all ?? [];
    }
}
