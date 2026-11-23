/** OAuth callback codes are safe, public error identifiers from the backend. */
export function identityErrorMessage(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case "IDENTITY_ALREADY_LINKED":
      return "auth.thisSignInMethodIsAlreadyLinked";
    case "IDENTITY_OWNED_BY_ANOTHER_USER":
      return "auth.thisSignInMethodBelongsToAnother";
    case "PROVIDER_ALREADY_LINKED":
      return "auth.yourCurrentKanbanGitAccountIsLinkedTo";
    case "ACCOUNT_LINK_REQUIRED":
    case "ACCOUNT_EXISTS_WITH_DIFFERENT_PROVIDER":
      return "auth.aKanbanGitAccountAlreadyUsesThisEmail";
    case "ACCOUNT_EMAIL_VERIFICATION_REQUIRED":
      return "auth.thePreviousSignInWasIncompleteChoose";
    case "invalid_state":
      return "auth.theAuthenticationSessionExpiredOrDoesNot";
    case "session_expired":
      return "auth.yourKanbanGitSessionExpiredPleaseSignIn";
    default:
      return "auth.googleGitHubAuthenticationWasNotCompletedTry";
  }
}
