import { getTrendingSkills } from '../../lib/skills';
import { ExplorerPageView } from '../../components/ExplorerPageView';

export default async function TrendingSkillsPage() {
    const skills = await getTrendingSkills();

    return (
        <ExplorerPageView
            variant="trending"
            skills={skills}
            defaultView="list"
        />
    );
}
