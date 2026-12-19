import { getAllSkills } from '../../lib/skills';
import { getSkillCategory } from '../../lib/categories';
import { ExplorerPageView } from '../../components/ExplorerPageView';

export default async function AllSkillsPage({
    searchParams,
}: {
    searchParams: Promise<{ category?: string }>;
}) {
    const params = await searchParams;
    const activeCategory = getSkillCategory(params.category);
    const allSkills = await getAllSkills();

    return (
        <ExplorerPageView
            variant="all"
            skills={allSkills}
            defaultView="list"
            initialCategory={activeCategory?.key ?? ''}
            syncCategoryToUrl
        />
    );
}
