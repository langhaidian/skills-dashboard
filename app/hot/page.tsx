import { getHotSkills } from '../../lib/skills';
import { ExplorerPageView } from '../../components/ExplorerPageView';

export default async function HotSkillsPage() {
    const skills = await getHotSkills();

    return (
        <ExplorerPageView
            variant="hot"
            skills={skills}
            defaultView="cards"
        />
    );
}
