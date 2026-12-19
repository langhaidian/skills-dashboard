import { getDashboardData } from '../lib/skills';
import { DashboardView } from '../components/DashboardView';

export default async function Home() {
    const data = await getDashboardData({
        topLimit: 8,
        ownerLimit: 6,
    });

    return <DashboardView data={data} />;
}
