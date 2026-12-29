import styles from "../history.module.css";

// A member tagged in a photo. x and y are % of the photo's width and height
export type PhotoTag = {
  memberId: string;
  name: string;
  photoIndex: number;
  x: number;
  y: number;
};

type HistoryPhotoTagsProps = {
  tags: PhotoTag[];
};

// Name labels on one photo, at the spot each member was tagged.
// The parent must be positioned (e.g. .photoFrame) and the same size as the photo.
export default function HistoryPhotoTags({ tags }: HistoryPhotoTagsProps) {
  return (
    <>
      {tags.map((tag) => (
        <span
          key={tag.memberId}
          className={styles.tagMarker}
          style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
        >
          <span className={styles.tagLabel}>{tag.name}</span>
          <span className={styles.tagDot} />
        </span>
      ))}
    </>
  );
}
