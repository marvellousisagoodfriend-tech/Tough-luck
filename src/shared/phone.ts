export type PhoneMessage = {
  id: string;
  username: string;
  text: string;
  createdAt: number;
};

export type PhoneBootstrap = {
  username: string;
  postId: string | null;
  friends: string[];
  friendRequests: string[];
  blockedUsers: string[];
  groupCodes: string[];
};

export type PhoneMessagesResponse = {
  messages: PhoneMessage[];
};

export type PhoneActionResponse = {
  status: 'ok';
  code?: string;
};
