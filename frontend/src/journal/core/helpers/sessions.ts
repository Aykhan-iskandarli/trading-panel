export type IMarketSession = 'asia' | 'london' | 'newyork';

// Sessiya saatları UTC ilə (yay/qış saatı fərqi nəzərə alınmır — göstərici üçün kifayətdir).
const sessionHours: Record<IMarketSession, [number, number]> = {
    asia: [0, 8],
    london: [7, 16],
    newyork: [12, 21],
};

export const activeSessions = (date: Date): IMarketSession[] => {
    const day = date.getUTCDay();
    if (day === 0 || day === 6) {
        return [];
    }
    const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
    return (Object.keys(sessionHours) as IMarketSession[])
        .filter((key) => hour >= sessionHours[key][0] && hour < sessionHours[key][1]);
};
