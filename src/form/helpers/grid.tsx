import type { ColProps, RowProps } from 'antd';
import { Col, Row } from 'antd';
import React, { createContext, useContext, useMemo } from 'react';
import type { ProFormGridConfig } from '../typing';

export const GridContext = createContext<ProFormGridConfig>({
  grid: false,
  colProps: undefined,
  rowProps: undefined,
});

interface CommonProps {
  Wrapper?: React.FC<{ children: React.ReactNode }>;
}

interface ColWrapperProps extends ColProps, CommonProps {
  variant?: string;
  fieldProps?: Record<string, unknown>;
}

export interface GridHelpers {
  RowWrapper: React.FC<RowProps & CommonProps>;
  ColWrapper: React.FC<ColWrapperProps>;
  grid: boolean;
}

export const gridHelpers: (
  config: ProFormGridConfig & CommonProps,
) => GridHelpers = ({ grid, rowProps, colProps }) => ({
  grid: !!grid,
  RowWrapper({ children, Wrapper, ...props } = {} as Record<string, unknown>) {
    if (!grid) {
      return Wrapper ? <Wrapper>{children}</Wrapper> : children;
    }

    return (
      <Row gutter={8} {...rowProps} {...props}>
        {children}
      </Row>
    );
  },
  ColWrapper(
    {
      children,
      Wrapper,
      variant,
      fieldProps,
      ...rest
    }: ColWrapperProps = {} as ColWrapperProps,
  ) {
    const props = useMemo(() => {
      const originProps = { ...colProps, ...rest };

      /**
       * `xs` takes precedence over `span`
       * avoid `span` doesn't work
       */
      if (
        typeof originProps.span === 'undefined' &&
        typeof originProps.xs === 'undefined'
      ) {
        originProps.xs = 24;
      }

      return originProps;
    }, [rest]);

    // LightFilter clone 传入的 variant/fieldProps 需透传给 ProFormItem，否则 lightProps 无 variant
    const childrenWithProps =
      (variant !== undefined || fieldProps !== undefined) &&
      React.Children.count(children) === 1 &&
      React.isValidElement(children)
        ? React.cloneElement(
            children as React.ReactElement<{
              fieldProps?: Record<string, unknown>;
            }>,
            {
              ...(variant !== undefined && { variant }),
              ...(fieldProps && {
                fieldProps: {
                  ...(
                    children as React.ReactElement<{
                      fieldProps?: Record<string, unknown>;
                    }>
                  )?.props?.fieldProps,
                  ...fieldProps,
                },
              }),
            },
          )
        : children;

    if (!grid) {
      return Wrapper ? (
        <Wrapper>{childrenWithProps}</Wrapper>
      ) : (
        childrenWithProps
      );
    }

    return <Col {...props}>{childrenWithProps}</Col>;
  },
});

export const useGridHelpers = (
  props?: (ProFormGridConfig & CommonProps) | boolean,
) => {
  const config = useMemo(() => {
    {
      if (typeof props === 'object') {
        return props;
      }
      return {
        grid: props,
      };
    }
  }, [props]);

  const { grid, colProps } = useContext(GridContext);

  return useMemo(
    () =>
      gridHelpers({
        grid: !!(grid || config.grid),
        rowProps: config?.rowProps,
        colProps: config?.colProps || colProps,
        Wrapper: config?.Wrapper,
      }),
    [
      config?.Wrapper,
      config.grid,
      grid,
      JSON.stringify([colProps, config?.colProps, config?.rowProps]),
    ],
  );
};
