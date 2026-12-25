import { MOCK_CHANNELS } from '../../data/mockData';
import { Channel, EpgProgram } from '../../types/domain';

/**
 * Multi-Provider Licensed Channel Integration Abstraction.
 *
 * Designed so SomStream can plug in multiple authorized external TV/sports
 * providers on the backend without exposing provider API keys or raw upstream
 * credentials in the mobile app.
 */
export interface ChannelProviderDescriptor {
  id: string;
  displayName: string;
  supportsEpg: boolean;
  supportsAdaptiveBitrate: boolean;
  requiresSignedPlaybackUrl: boolean;
  status: 'mock_active' | 'awaiting_credentials';
}

export interface IChannelProvider {
  descriptor: ChannelProviderDescriptor;
  fetchChannels(): Promise<Channel[]>;
  fetchChannelEpg(channelId: string): Promise<EpgProgram[]>;
  resolveAuthorizedStreamUrl(channelId: string): Promise<{
    streamUrl: string;
    adaptiveBitrate: boolean;
    licenseType: 'mock-sample' | 'signed-hls';
  }>;
}

class MockChannelProvider implements IChannelProvider {
  public descriptor: ChannelProviderDescriptor = {
    id: 'mock-licensed-provider',
    displayName: 'SomStream Mock Channel Aggregator',
    supportsEpg: true,
    supportsAdaptiveBitrate: true,
    requiresSignedPlaybackUrl: true,
    status: 'mock_active',
  };

  async fetchChannels(): Promise<Channel[]> {
    return MOCK_CHANNELS;
  }

  async fetchChannelEpg(channelId: string): Promise<EpgProgram[]> {
    const channel = MOCK_CHANNELS.find((item) => item.id === channelId);
    return channel?.epg ?? [];
  }

  async resolveAuthorizedStreamUrl(channelId: string) {
    const channel = MOCK_CHANNELS.find((item) => item.id === channelId);
    return {
      streamUrl: channel?.streamUrl ?? MOCK_CHANNELS[0].streamUrl,
      adaptiveBitrate: true,
      licenseType: 'mock-sample' as const,
    };
  }
}

export class ChannelProviderRegistry {
  private providers = new Map<string, IChannelProvider>();

  constructor() {
    const mockProvider = new MockChannelProvider();
    this.register(mockProvider);
  }

  register(provider: IChannelProvider): void {
    this.providers.set(provider.descriptor.id, provider);
  }

  getAllDescriptors(): ChannelProviderDescriptor[] {
    return Array.from(this.providers.values()).map((p) => p.descriptor);
  }

  getDefaultProvider(): IChannelProvider {
    return this.providers.get('mock-licensed-provider')!;
  }
}

export const channelProviderRegistry = new ChannelProviderRegistry();
