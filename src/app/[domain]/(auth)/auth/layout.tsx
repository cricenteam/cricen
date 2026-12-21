import LanguageSwitcher from 'src/component/common/LanguageSwitcher';

export const metadata: any = {
    title: 'Campus Authentication | Access Center',
    description: 'Select your role to login to your student, teacher, admin, or officer campus workstation.',
};
export default function CampusAuthLayout({ children }: any) {
    return (
        <div className="relative min-h-screen bg-bg-subtle text-fg magic-grid-bg">
            <div className="fixed top-3 right-3 z-40">
                <LanguageSwitcher variant="compact" scope="website" />
            </div>
            {children}
        </div>
    );
}
