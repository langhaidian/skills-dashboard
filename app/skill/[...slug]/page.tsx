import {
    findSkillBySlug,
    getAllSkills,
    getSkillDetail,
    normalizeSkillKey,
    parseSkillSlug,
} from '../../../lib/skills';
import { SkillDetailView } from '../../../components/SkillDetailView';

export default async function SkillDetailPage({
    params,
}: {
    params: Promise<{ slug: string[] }>;
}) {
    const { slug } = await params;
    const parsedSlug = parseSkillSlug(slug);

    if (!parsedSlug) {
        return <SkillDetailView status="invalid" />;
    }

    const [skill, catalogSkills] = await Promise.all([
        getSkillDetail(parsedSlug.owner, parsedSlug.repo, parsedSlug.name),
        getAllSkills(),
    ]);

    if (!skill) {
        return (
            <SkillDetailView
                status="not-found"
                requestedSlug={`${parsedSlug.owner}/${parsedSlug.repo}/${parsedSlug.name}`}
            />
        );
    }

    const currentKey = normalizeSkillKey(skill);
    const catalogMatch = findSkillBySlug(catalogSkills, skill) ?? null;

    // Related skills: prioritize same owner/repo, then same owner, then top catalog recommendations
    const otherSkills = catalogSkills.filter((item) => normalizeSkillKey(item) !== currentKey);
    const sameRepoSkills = otherSkills.filter(
        (item) => item.owner === skill.owner && item.repo === skill.repo
    );
    const sameOwnerSkills = otherSkills.filter(
        (item) => item.owner === skill.owner && item.repo !== skill.repo
    );
    const remainingTopSkills = otherSkills.filter((item) => item.owner !== skill.owner);
    const relatedSkills = [...sameRepoSkills, ...sameOwnerSkills, ...remainingTopSkills].slice(0, 6);
    const hasSameOwnerRelated = sameRepoSkills.length > 0 || sameOwnerSkills.length > 0;

    return (
        <SkillDetailView
            status="ready"
            skill={skill}
            catalogMatch={catalogMatch}
            relatedSkills={relatedSkills}
            hasSameOwnerRelated={hasSameOwnerRelated}
        />
    );
}
