import { Group, Skeleton, Stack, Text } from '../../download/host';
import styles from './discover.module.css';

/** What a page looks like before it has anything: rows of covers, so that nothing jumps when it fills. */
export const LoadingRows = ({ caption }: { caption: string }) => (
    <Stack gap="xl">
        <Text isMuted size="sm">
            {caption}
        </Text>
        {[0, 1, 2].map((row) => (
            <Stack gap="sm" key={row}>
                <Skeleton borderRadius="4px" height={22} width="12rem" />
                <Group gap="md" wrap="nowrap">
                    {[0, 1, 2, 3, 4, 5].map((card) => (
                        <div className={styles.skeletonCard} key={card}>
                            <Skeleton borderRadius="4px" height="100%" width="100%" />
                        </div>
                    ))}
                </Group>
            </Stack>
        ))}
    </Stack>
);
