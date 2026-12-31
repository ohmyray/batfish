// When the user's config does not provide appWrapper, we use this.
export default function EmptyApplicationWrapper(props: Record<string, any>) {
  return props.children;
}
